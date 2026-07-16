const { User } = require('../models');
const { Op } = require('sequelize');
const { serverError } = require('../lib/errors');

exports.list = async (req, res) => {
  try {
    const { page = 1, limit = 20, search } = req.query;
    const where = { role: 'client' };

    if (search) {
      const term = `%${search}%`;
      where[Op.or] = [
        { firstName: { [Op.iLike]: term } },
        { lastName: { [Op.iLike]: term } },
        { mobile: { [Op.iLike]: term } },
        { email: { [Op.iLike]: term } },
        { nationalId: { [Op.iLike]: term } },
        { externalClientId: { [Op.iLike]: term } },
      ];
    }

    const offset = (Math.max(1, +page) - 1) * +limit;
    const { count, rows } = await User.findAndCountAll({
      where,
      attributes: { exclude: ['passwordHash'] },
      order: [['createdAt', 'DESC']],
      limit: +limit,
      offset,
    });

    const clients = rows.map((r) => {
      const o = r.toJSON();
      o._id = o.id;
      return o;
    });

    res.json({ clients, total: count, page: +page, limit: +limit });
  } catch (e) {
    serverError(res, e);
  }
};
