const { DataTypes } = require('sequelize');

module.exports = {
  async up({ context }) {
    const columns = await context.describeTable('chat_messages');
    const additions = [
      ['attachment', { type: DataTypes.STRING }],
      ['attachment_name', { type: DataTypes.STRING(255) }],
      ['attachment_mime', { type: DataTypes.STRING(100) }],
      ['attachment_size', { type: DataTypes.INTEGER }],
    ];
    for (const [name, definition] of additions) {
      if (!columns[name]) await context.addColumn('chat_messages', name, definition);
    }
  },

  async down({ context }) {
    const columns = await context.describeTable('chat_messages');
    for (const name of ['attachment_size', 'attachment_mime', 'attachment_name', 'attachment']) {
      if (columns[name]) await context.removeColumn('chat_messages', name);
    }
  },
};
