const { DataTypes } = require('sequelize');

module.exports = {
  async up({ context }) {
    await context.addColumn('tasks', 'closed_at', {
      type: DataTypes.DATE,
      allowNull: true,
    });
    await context.sequelize.query(
      `UPDATE tasks SET closed_at = updated_at WHERE status = 'closed' AND closed_at IS NULL`,
    );
  },
  async down({ context }) {
    await context.removeColumn('tasks', 'closed_at');
  },
};
