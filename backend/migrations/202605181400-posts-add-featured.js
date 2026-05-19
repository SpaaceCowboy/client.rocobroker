const { DataTypes } = require('sequelize');

module.exports = {
  // Idempotent: prod boot runs sequelize.sync({alter:false}) BEFORE migrations,
  // so on a fresh DB the column already exists from the model definition by
  // the time we get here. Guard so the migration is a no-op in that case.
  async up({ context }) {
    const table = await context.describeTable('posts');
    if (!('featured' in table)) {
      await context.addColumn('posts', 'featured', {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      });
    }
    const indexes = await context.showIndex('posts').catch(() => []);
    const hasIndex = indexes.some((i) =>
      Array.isArray(i.fields)
        ? i.fields.some((f) => (f.attribute || f.name) === 'featured')
        : false,
    );
    if (!hasIndex) await context.addIndex('posts', ['featured']);
  },
  async down({ context }) {
    await context.removeIndex('posts', ['featured']).catch(() => {});
    await context.removeColumn('posts', 'featured').catch(() => {});
  },
};
