const { DataTypes } = require('sequelize');

module.exports = {
  async up({ context }) {
    const tables = await context.showAllTables();
    if (!tables.includes('client_accounts')) {
      await context.createTable('client_accounts', {
        id: {
          type: DataTypes.UUID,
          allowNull: false,
          primaryKey: true,
          defaultValue: DataTypes.UUIDV4,
        },
        user_id: {
          type: DataTypes.UUID,
          allowNull: false,
          references: { model: 'users', key: 'id' },
          onUpdate: 'CASCADE',
          onDelete: 'CASCADE',
        },
        account_type: { type: DataTypes.STRING, allowNull: false },
        status: { type: DataTypes.STRING, allowNull: false, defaultValue: 'active' },
        source: { type: DataTypes.STRING, allowNull: false, defaultValue: 'main_platform_import' },
        source_account_type: { type: DataTypes.STRING, allowNull: true },
        import_batch_id: { type: DataTypes.STRING, allowNull: true },
        imported_at: { type: DataTypes.DATE, allowNull: true },
        created_at: { type: DataTypes.DATE, allowNull: false },
        updated_at: { type: DataTypes.DATE, allowNull: false },
      });
    }

    const indexes = await context.showIndex('client_accounts');
    if (!indexes.some((index) => index.name === 'client_accounts_user_type_unique')) {
      await context.addIndex('client_accounts', ['user_id', 'account_type'], {
        name: 'client_accounts_user_type_unique',
        unique: true,
      });
    }
    if (!indexes.some((index) => index.name === 'client_accounts_import_batch_id')) {
      await context.addIndex('client_accounts', ['import_batch_id'], {
        name: 'client_accounts_import_batch_id',
      });
    }
  },

  async down({ context }) {
    const tables = await context.showAllTables();
    if (tables.includes('client_accounts')) await context.dropTable('client_accounts');
  },
};
