const { DataTypes } = require('sequelize');

module.exports = {
  async up({ context }) {
    await context.removeColumn('tasks', 'ref_id');
  },
  async down({ context }) {
    await context.addColumn('tasks', 'ref_id', { type: DataTypes.STRING });
  },
};
