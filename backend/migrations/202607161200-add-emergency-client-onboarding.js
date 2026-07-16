const { DataTypes } = require('sequelize');

function hasIndex(indexes, fields, { unique = false } = {}) {
  return indexes.some((index) => {
    if (unique && !index.unique) return false;
    const actual = (index.fields || []).map((field) => field.attribute || field.name);
    return fields.length === actual.length && fields.every((field, i) => field === actual[i]);
  });
}

module.exports = {
  async up({ context }) {
    let users = await context.describeTable('users');
    if (!users.external_client_id) await context.addColumn('users', 'external_client_id', {
      type: DataTypes.STRING,
      allowNull: true,
    });
    if (!users.must_verify_login_otp) await context.addColumn('users', 'must_verify_login_otp', {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    });
    if (!users.must_change_password) await context.addColumn('users', 'must_change_password', {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    });
    if (!users.emergency_imported_at) await context.addColumn('users', 'emergency_imported_at', {
      type: DataTypes.DATE,
      allowNull: true,
    });
    if (!users.emergency_import_batch_id) await context.addColumn('users', 'emergency_import_batch_id', {
      type: DataTypes.STRING,
      allowNull: true,
    });
    let indexes = await context.showIndex('users');
    if (!hasIndex(indexes, ['external_client_id'], { unique: true })) await context.addIndex('users', ['external_client_id'], {
      name: 'users_external_client_id_unique',
      unique: true,
    });
    if (!hasIndex(indexes, ['emergency_import_batch_id'])) await context.addIndex('users', ['emergency_import_batch_id'], {
      name: 'users_emergency_import_batch_id',
    });

    const otpCodes = await context.describeTable('otp_codes');
    if (!otpCodes.user_id) await context.addColumn('otp_codes', 'user_id', {
      type: DataTypes.UUID,
      allowNull: true,
      references: { model: 'users', key: 'id' },
      onDelete: 'CASCADE',
    });
    if (!otpCodes.purpose) await context.addColumn('otp_codes', 'purpose', {
      type: DataTypes.STRING,
      allowNull: true,
    });
    if (!otpCodes.attempt_count) await context.addColumn('otp_codes', 'attempt_count', {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    });
    indexes = await context.showIndex('otp_codes');
    if (!hasIndex(indexes, ['user_id', 'purpose', 'consumed'])) await context.addIndex('otp_codes', ['user_id', 'purpose', 'consumed'], {
      name: 'otp_codes_user_purpose_consumed',
    });
  },

  async down({ context }) {
    let indexes = await context.showIndex('otp_codes');
    if (indexes.some((index) => index.name === 'otp_codes_user_purpose_consumed')) {
      await context.removeIndex('otp_codes', 'otp_codes_user_purpose_consumed');
    }
    let table = await context.describeTable('otp_codes');
    if (table.attempt_count) await context.removeColumn('otp_codes', 'attempt_count');
    if (table.purpose) await context.removeColumn('otp_codes', 'purpose');
    if (table.user_id) await context.removeColumn('otp_codes', 'user_id');

    indexes = await context.showIndex('users');
    if (indexes.some((index) => index.name === 'users_emergency_import_batch_id')) {
      await context.removeIndex('users', 'users_emergency_import_batch_id');
    }
    if (indexes.some((index) => index.name === 'users_external_client_id_unique')) {
      await context.removeIndex('users', 'users_external_client_id_unique');
    }
    table = await context.describeTable('users');
    if (table.emergency_import_batch_id) await context.removeColumn('users', 'emergency_import_batch_id');
    if (table.emergency_imported_at) await context.removeColumn('users', 'emergency_imported_at');
    if (table.must_change_password) await context.removeColumn('users', 'must_change_password');
    if (table.must_verify_login_otp) await context.removeColumn('users', 'must_verify_login_otp');
    if (table.external_client_id) await context.removeColumn('users', 'external_client_id');
  },
};
