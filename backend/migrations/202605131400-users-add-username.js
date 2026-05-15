const { DataTypes } = require('sequelize');

module.exports = {
  async up({ context }) {
    await context.addColumn('users', 'username', {
      type: DataTypes.STRING,
      allowNull: true,
      unique: true,
    });
    await context.addIndex('users', ['username'], { unique: true, name: 'users_username_unique' });
  },
  async down({ context }) {
    await context.removeIndex('users', 'users_username_unique');
    await context.removeColumn('users', 'username');
  },
};
