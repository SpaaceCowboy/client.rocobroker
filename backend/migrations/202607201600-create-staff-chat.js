const { DataTypes } = require('sequelize');
const { randomUUID } = require('crypto');

module.exports = {
  async up({ context }) {
    let tables = await context.showAllTables();
    if (!tables.includes('staff_chat_rooms')) await context.createTable('staff_chat_rooms', {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
      name: { type: DataTypes.STRING, allowNull: false },
      kind: { type: DataTypes.STRING, allowNull: false, defaultValue: 'channel' },
      slug: { type: DataTypes.STRING, allowNull: false, unique: true },
      created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
      updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    });

    tables = await context.showAllTables();
    if (!tables.includes('staff_chat_messages')) await context.createTable('staff_chat_messages', {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
      room_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'staff_chat_rooms', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      sender_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      body: { type: DataTypes.TEXT, allowNull: false },
      created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
      updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    });
    let indexes = await context.showIndex('staff_chat_messages');
    if (!indexes.some((index) => index.name === 'staff_chat_messages_room_created_at')) {
      await context.addIndex('staff_chat_messages', ['room_id', 'created_at'], {
        name: 'staff_chat_messages_room_created_at',
      });
    }

    tables = await context.showAllTables();
    if (!tables.includes('staff_chat_reads')) await context.createTable('staff_chat_reads', {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
      room_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'staff_chat_rooms', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      user_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      last_read_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
      created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
      updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    });
    indexes = await context.showIndex('staff_chat_reads');
    if (!indexes.some((index) => index.name === 'staff_chat_reads_room_user_unique')) {
      await context.addIndex('staff_chat_reads', ['room_id', 'user_id'], {
        name: 'staff_chat_reads_room_user_unique',
        unique: true,
      });
    }

    const [existing] = await context.sequelize.query(
      'SELECT id FROM staff_chat_rooms WHERE slug = :slug LIMIT 1',
      { replacements: { slug: 'staff-operations' } },
    );
    if (existing.length === 0) {
      await context.bulkInsert('staff_chat_rooms', [{
        id: randomUUID(),
        name: 'اتاق عملیات کارکنان',
        kind: 'channel',
        slug: 'staff-operations',
        created_at: new Date(),
        updated_at: new Date(),
      }]);
    }
  },

  async down({ context }) {
    await context.dropTable('staff_chat_reads');
    await context.dropTable('staff_chat_messages');
    await context.dropTable('staff_chat_rooms');
  },
};
