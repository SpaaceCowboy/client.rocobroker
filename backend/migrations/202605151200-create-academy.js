const { DataTypes } = require('sequelize');

module.exports = {
  async up({ context }) {
    await context.createTable('post_categories', {
      id:          { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
      name:        { type: DataTypes.STRING, allowNull: false },
      slug:        { type: DataTypes.STRING, allowNull: false, unique: true },
      description: { type: DataTypes.TEXT },
      created_at:  { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
      updated_at:  { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    });
    await context.addIndex('post_categories', ['slug'], { unique: true });

    await context.createTable('post_tags', {
      id:         { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
      name:       { type: DataTypes.STRING, allowNull: false },
      slug:       { type: DataTypes.STRING, allowNull: false, unique: true },
      created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
      updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    });
    await context.addIndex('post_tags', ['slug'], { unique: true });

    await context.createTable('posts', {
      id:               { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
      title:            { type: DataTypes.STRING, allowNull: false },
      slug:             { type: DataTypes.STRING, allowNull: false, unique: true },
      excerpt:          { type: DataTypes.TEXT },
      body:             { type: DataTypes.TEXT },
      type:             { type: DataTypes.ENUM('article', 'guide', 'video', 'glossary'), defaultValue: 'article' },
      status:           { type: DataTypes.ENUM('draft', 'published'), defaultValue: 'draft' },
      featured_image:   { type: DataTypes.STRING },
      video_url:        { type: DataTypes.STRING },
      glossary_term:    { type: DataTypes.STRING },
      seo_title:        { type: DataTypes.STRING },
      seo_description:  { type: DataTypes.TEXT },
      og_image:         { type: DataTypes.STRING },
      published_at:     { type: DataTypes.DATE },
      category_id:      { type: DataTypes.UUID, references: { model: 'post_categories', key: 'id' }, onDelete: 'SET NULL' },
      author_id:        { type: DataTypes.UUID, references: { model: 'users', key: 'id' }, onDelete: 'SET NULL' },
      created_at:       { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
      updated_at:       { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    });
    await context.addIndex('posts', ['slug'], { unique: true });
    await context.addIndex('posts', ['status']);
    await context.addIndex('posts', ['type']);
    await context.addIndex('posts', ['category_id']);
    await context.addIndex('posts', ['published_at']);

    await context.createTable('post_tag_links', {
      id:         { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
      post_id:    { type: DataTypes.UUID, allowNull: false, references: { model: 'posts',     key: 'id' }, onDelete: 'CASCADE' },
      tag_id:     { type: DataTypes.UUID, allowNull: false, references: { model: 'post_tags', key: 'id' }, onDelete: 'CASCADE' },
      created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    });
    await context.addIndex('post_tag_links', ['post_id', 'tag_id'], { unique: true });
    await context.addIndex('post_tag_links', ['tag_id']);
  },
  async down({ context }) {
    await context.dropTable('post_tag_links');
    await context.dropTable('posts');
    await context.dropTable('post_tags');
    await context.dropTable('post_categories');
    await context.sequelize.query('DROP TYPE IF EXISTS "enum_posts_type"');
    await context.sequelize.query('DROP TYPE IF EXISTS "enum_posts_status"');
  },
};
