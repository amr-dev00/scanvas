'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const { DataTypes } = Sequelize;
    const timestamps = {
      created_at: { type: DataTypes.DATE, allowNull: false },
      updated_at: { type: DataTypes.DATE, allowNull: false },
    };
    const userFk = (onDelete, allowNull) => ({
      type: DataTypes.UUID,
      allowNull,
      references: { model: 'users', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete,
    });

    await queryInterface.createTable('users', {
      id: { type: DataTypes.UUID, primaryKey: true },
      email: { type: DataTypes.STRING(320), allowNull: false, unique: true },
      password_hash: { type: DataTypes.STRING, allowNull: true },
      google_id: { type: DataTypes.STRING, allowNull: true, unique: true },
      name: { type: DataTypes.STRING(120), allowNull: false },
      locale: { type: DataTypes.STRING(2), allowNull: false, defaultValue: 'en' },
      role: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'user' },
      plan: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'trial' },
      trial_ends_at: { type: DataTypes.DATE, allowNull: true },
      email_verified_at: { type: DataTypes.DATE, allowNull: true },
      disabled_at: { type: DataTypes.DATE, allowNull: true },
      last_active_at: { type: DataTypes.DATE, allowNull: true },
      ...timestamps,
    });
    await queryInterface.addIndex('users', ['plan', 'trial_ends_at']);

    await queryInterface.createTable('refresh_tokens', {
      id: { type: DataTypes.UUID, primaryKey: true },
      user_id: userFk('CASCADE', false),
      token_hash: { type: DataTypes.STRING(64), allowNull: false, unique: true },
      expires_at: { type: DataTypes.DATE, allowNull: false },
      revoked_at: { type: DataTypes.DATE, allowNull: true },
      ...timestamps,
    });
    await queryInterface.addIndex('refresh_tokens', ['user_id']);

    await queryInterface.createTable('email_tokens', {
      id: { type: DataTypes.UUID, primaryKey: true },
      user_id: userFk('CASCADE', false),
      purpose: { type: DataTypes.STRING(10), allowNull: false },
      token_hash: { type: DataTypes.STRING(64), allowNull: false, unique: true },
      expires_at: { type: DataTypes.DATE, allowNull: false },
      used_at: { type: DataTypes.DATE, allowNull: true },
      ...timestamps,
    });
    await queryInterface.addIndex('email_tokens', ['user_id', 'purpose']);

    await queryInterface.createTable('activity_events', {
      id: { type: DataTypes.UUID, primaryKey: true },
      user_id: userFk('SET NULL', true),
      actor_id: userFk('SET NULL', true),
      action: { type: DataTypes.STRING(40), allowNull: false },
      target_type: { type: DataTypes.STRING(30), allowNull: true },
      target_id: { type: DataTypes.STRING(64), allowNull: true },
      meta: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
      created_at: { type: DataTypes.DATE, allowNull: false },
    });
    await queryInterface.addIndex('activity_events', ['user_id', 'created_at']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('activity_events');
    await queryInterface.dropTable('email_tokens');
    await queryInterface.dropTable('refresh_tokens');
    await queryInterface.dropTable('users');
  },
};
