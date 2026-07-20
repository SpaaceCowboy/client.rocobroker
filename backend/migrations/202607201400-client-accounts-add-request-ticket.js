const { DataTypes } = require('sequelize');

module.exports = {
  async up({ context }) {
    const table = await context.describeTable('client_accounts');
    if (!table.request_ticket_id) {
      await context.addColumn('client_accounts', 'request_ticket_id', {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: 'tickets', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      });
    }
    const indexes = await context.showIndex('client_accounts');
    if (!indexes.some((index) => index.name === 'client_accounts_request_ticket_id')) {
      await context.addIndex('client_accounts', ['request_ticket_id'], {
        name: 'client_accounts_request_ticket_id',
      });
    }
  },

  async down({ context }) {
    const indexes = await context.showIndex('client_accounts');
    if (indexes.some((index) => index.name === 'client_accounts_request_ticket_id')) {
      await context.removeIndex('client_accounts', 'client_accounts_request_ticket_id');
    }
    const table = await context.describeTable('client_accounts');
    if (table.request_ticket_id) await context.removeColumn('client_accounts', 'request_ticket_id');
  },
};
