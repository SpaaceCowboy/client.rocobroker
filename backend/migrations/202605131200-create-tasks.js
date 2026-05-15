const { DataTypes } = require('sequelize');

module.exports = {
  async up({ context }) {
    await context.createTable('tasks', {
      id:               { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
      title:            { type: DataTypes.STRING, allowNull: false },
      category:         { type: DataTypes.ENUM('kyc', 'ticket', 'chat', 'social_trading', 'general'), defaultValue: 'general' },
      status:           { type: DataTypes.ENUM('open', 'closed'), defaultValue: 'open' },
      body:             { type: DataTypes.TEXT },
      ref_id:           { type: DataTypes.STRING },
      body_edited_at:   { type: DataTypes.DATE },
      customer_id:      { type: DataTypes.UUID, references: { model: 'users', key: 'id' }, onDelete: 'CASCADE' },
      created_by_id:    { type: DataTypes.UUID, references: { model: 'users', key: 'id' } },
      body_edited_by_id:{ type: DataTypes.UUID, references: { model: 'users', key: 'id' } },
      created_at:       { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
      updated_at:       { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    });
    await context.addIndex('tasks', ['customer_id']);
    await context.addIndex('tasks', ['status']);
    await context.addIndex('tasks', ['category']);
    await context.addIndex('tasks', ['updated_at']);

    await context.createTable('task_comments', {
      id:          { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
      task_id:     { type: DataTypes.UUID, allowNull: false, references: { model: 'tasks', key: 'id' }, onDelete: 'CASCADE' },
      author_id:   { type: DataTypes.UUID, allowNull: false, references: { model: 'users', key: 'id' } },
      body:        { type: DataTypes.TEXT, allowNull: false },
      created_at:  { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    });
    await context.addIndex('task_comments', ['task_id', 'created_at']);

    await context.createTable('task_reads', {
      id:            { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
      task_id:       { type: DataTypes.UUID, allowNull: false, references: { model: 'tasks', key: 'id' }, onDelete: 'CASCADE' },
      user_id:       { type: DataTypes.UUID, allowNull: false, references: { model: 'users', key: 'id' }, onDelete: 'CASCADE' },
      last_seen_at:  { type: DataTypes.DATE, allowNull: false },
      created_at:    { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    });
    await context.addIndex('task_reads', ['task_id', 'user_id'], { unique: true });
  },
  async down({ context }) {
    await context.dropTable('task_reads');
    await context.dropTable('task_comments');
    await context.dropTable('tasks');
    await context.sequelize.query('DROP TYPE IF EXISTS "enum_tasks_category"');
    await context.sequelize.query('DROP TYPE IF EXISTS "enum_tasks_status"');
  },
};
