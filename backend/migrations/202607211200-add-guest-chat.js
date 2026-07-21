const { DataTypes } = require('sequelize');

module.exports = {
  async up({ context }) {
    const tables = await context.showAllTables();
    if (!tables.includes('guest_chat_sessions')) {
      await context.createTable('guest_chat_sessions', {
        id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
        name: { type: DataTypes.STRING(120), allowNull: false },
        email: { type: DataTypes.STRING(254), allowNull: false },
        mobile: { type: DataTypes.STRING(40), allowNull: false },
        token_hash: { type: DataTypes.STRING(64), allowNull: false, unique: true },
        expires_at: { type: DataTypes.DATE, allowNull: false },
        last_seen_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
        created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
        updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
      });
      await context.addIndex('guest_chat_sessions', ['email'], { name: 'guest_chat_sessions_email' });
      await context.addIndex('guest_chat_sessions', ['expires_at'], { name: 'guest_chat_sessions_expires_at' });
    }

    const roomColumns = await context.describeTable('chat_rooms');
    if (roomColumns.client_id && roomColumns.client_id.allowNull === false) {
      await context.changeColumn('chat_rooms', 'client_id', {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      });
    }
    if (!roomColumns.guest_session_id) {
      await context.addColumn('chat_rooms', 'guest_session_id', {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: 'guest_chat_sessions', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      });
    }
    const indexes = await context.showIndex('chat_rooms');
    if (!indexes.some((index) => index.name === 'chat_rooms_guest_session_id')) {
      await context.addIndex('chat_rooms', ['guest_session_id'], { name: 'chat_rooms_guest_session_id' });
    }

    const messageColumns = await context.describeTable('chat_messages');
    if (messageColumns.sender_id && messageColumns.sender_id.allowNull === false) {
      await context.changeColumn('chat_messages', 'sender_id', {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      });
    }
  },

  async down({ context }) {
    await context.sequelize.query("DELETE FROM chat_messages WHERE room LIKE 'guest:%'");
    await context.sequelize.query('DELETE FROM chat_rooms WHERE guest_session_id IS NOT NULL');
    const roomColumns = await context.describeTable('chat_rooms');
    if (roomColumns.guest_session_id) await context.removeColumn('chat_rooms', 'guest_session_id');
    if (roomColumns.client_id) {
      await context.changeColumn('chat_rooms', 'client_id', {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      });
    }
    const messageColumns = await context.describeTable('chat_messages');
    if (messageColumns.sender_id) {
      await context.changeColumn('chat_messages', 'sender_id', {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      });
    }
    const tables = await context.showAllTables();
    if (tables.includes('guest_chat_sessions')) await context.dropTable('guest_chat_sessions');
  },
};
