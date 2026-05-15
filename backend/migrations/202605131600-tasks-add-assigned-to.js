const { DataTypes } = require('sequelize');

module.exports = {
  async up({ context }) {
    await context.addColumn('tasks', 'assigned_to_id', {
      type: DataTypes.UUID,
      allowNull: true,
      references: { model: 'users', key: 'id' },
      onDelete: 'SET NULL',
    });
    await context.addIndex('tasks', ['assigned_to_id']);
  },
  async down({ context }) {
    await context.removeIndex('tasks', ['assigned_to_id']);
    await context.removeColumn('tasks', 'assigned_to_id');
  },
};
