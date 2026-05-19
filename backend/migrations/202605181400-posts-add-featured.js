const { DataTypes } = require('sequelize');

module.exports = {
  async up({ context }) {
    await context.addColumn('posts', 'featured', {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    });
    await context.addIndex('posts', ['featured']);
  },
  async down({ context }) {
    await context.removeIndex('posts', ['featured']);
    await context.removeColumn('posts', 'featured');
  },
};
