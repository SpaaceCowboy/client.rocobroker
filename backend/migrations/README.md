# Migrations

All schema changes after the first production deploy MUST go through this
folder. `sequelize.sync({ alter: true })` is dev-only — in production we run
plain `sync({ alter: false })` (creates missing tables, never alters
existing ones) plus all pending migrations from this directory.

## Adding a migration

1. Create `YYYYMMDDHHMM-short-name.js` in this folder.
2. Export `up({ context })` and (optionally) `down({ context })`. The
   `context` is a Sequelize QueryInterface — use `addColumn`,
   `removeColumn`, `addIndex`, etc.

```js
module.exports = {
  async up({ context }) {
    await context.addColumn('users', 'newField', {
      type: require('sequelize').DataTypes.STRING,
      allowNull: true,
    });
  },
  async down({ context }) {
    await context.removeColumn('users', 'newField');
  },
};
```

3. **Also update the model in `src/models/index.js`** so dev environments
   (`sync({ alter: true })`) and production (migrations) stay aligned.

## Running

```
npm run migrate           # apply all pending
npm run migrate:status    # show executed + pending
npm run migrate:down      # roll back the most recent
```

In production, migrations run automatically on server boot (`server.js`
calls `runMigrations()` after `sequelize.authenticate()`).

## State tracking

Applied migrations are recorded in the `sequelize_meta` table.
