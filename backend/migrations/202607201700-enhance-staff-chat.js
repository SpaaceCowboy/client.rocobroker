const { DataTypes } = require('sequelize');

module.exports = {
  async up({ context }) {
    let table = await context.describeTable('staff_chat_messages');
    if (!table.reply_to_id) await context.addColumn('staff_chat_messages', 'reply_to_id', {
      type: DataTypes.UUID,
      allowNull: true,
      references: { model: 'staff_chat_messages', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
    });
    if (!table.edited_at) await context.addColumn('staff_chat_messages', 'edited_at', {
      type: DataTypes.DATE,
      allowNull: true,
    });
    if (!table.context_type) await context.addColumn('staff_chat_messages', 'context_type', {
      type: DataTypes.STRING,
      allowNull: true,
    });
    if (!table.context_id) await context.addColumn('staff_chat_messages', 'context_id', {
      type: DataTypes.STRING,
      allowNull: true,
    });
    if (!table.context_snapshot) await context.addColumn('staff_chat_messages', 'context_snapshot', {
      type: DataTypes.JSONB,
      allowNull: true,
    });

    const indexes = await context.showIndex('staff_chat_messages');
    if (!indexes.some((index) => index.name === 'staff_chat_messages_reply_to_id')) {
      await context.addIndex('staff_chat_messages', ['reply_to_id'], {
        name: 'staff_chat_messages_reply_to_id',
      });
    }
    if (!indexes.some((index) => index.name === 'staff_chat_messages_context')) {
      await context.addIndex('staff_chat_messages', ['context_type', 'context_id'], {
        name: 'staff_chat_messages_context',
      });
    }
  },

  async down({ context }) {
    const indexes = await context.showIndex('staff_chat_messages');
    if (indexes.some((index) => index.name === 'staff_chat_messages_context')) {
      await context.removeIndex('staff_chat_messages', 'staff_chat_messages_context');
    }
    if (indexes.some((index) => index.name === 'staff_chat_messages_reply_to_id')) {
      await context.removeIndex('staff_chat_messages', 'staff_chat_messages_reply_to_id');
    }
    const table = await context.describeTable('staff_chat_messages');
    if (table.context_snapshot) await context.removeColumn('staff_chat_messages', 'context_snapshot');
    if (table.context_id) await context.removeColumn('staff_chat_messages', 'context_id');
    if (table.context_type) await context.removeColumn('staff_chat_messages', 'context_type');
    if (table.edited_at) await context.removeColumn('staff_chat_messages', 'edited_at');
    if (table.reply_to_id) await context.removeColumn('staff_chat_messages', 'reply_to_id');
  },
};
