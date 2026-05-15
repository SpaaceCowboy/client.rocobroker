const { DataTypes } = require('sequelize');

module.exports = {
  async up({ context }) {
    await context.addColumn('tasks', 'assigned_by_id', {
      type: DataTypes.UUID,
      allowNull: true,
      references: { model: 'users', key: 'id' },
      onDelete: 'SET NULL',
    });
    await context.addIndex('tasks', ['assigned_by_id']);
    // Best-effort backfill: for tasks that already have an assignee, assume
    // the creator was the assigner (true in ~95% of cases). Without this,
    // the "done" popup wouldn't fire for pre-existing assignments.
    await context.sequelize.query(
      `UPDATE tasks SET assigned_by_id = created_by_id
        WHERE assigned_to_id IS NOT NULL AND assigned_by_id IS NULL`,
    );
  },
  async down({ context }) {
    await context.removeIndex('tasks', ['assigned_by_id']);
    await context.removeColumn('tasks', 'assigned_by_id');
  },
};
