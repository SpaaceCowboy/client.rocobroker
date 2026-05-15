const { DataTypes } = require('sequelize');

module.exports = {
  async up({ context }) {
    await context.addColumn('providers', 'winrate', {
      type: DataTypes.DECIMAL(10, 2),
      defaultValue: 0,
    });
    await context.addColumn('providers', 'total_trades', {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    });
    await context.addColumn('providers', 'profitable_trades', {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    });
    await context.addColumn('providers', 'losing_trades', {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    });
  },
  async down({ context }) {
    await context.removeColumn('providers', 'winrate');
    await context.removeColumn('providers', 'total_trades');
    await context.removeColumn('providers', 'profitable_trades');
    await context.removeColumn('providers', 'losing_trades');
  },
};
