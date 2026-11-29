'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const { DataTypes } = Sequelize;
    const timestamps = {
      created_at: { type: DataTypes.DATE, allowNull: false },
      updated_at: { type: DataTypes.DATE, allowNull: false },
    };
    const fk = (model) => ({
      type: DataTypes.UUID,
      allowNull: false,
      references: { model, key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
    });

    await queryInterface.createTable('qr_codes', {
      id: { type: DataTypes.UUID, primaryKey: true },
      user_id: fk('users'),
      kind: { type: DataTypes.STRING(10), allowNull: false },
      type: { type: DataTypes.STRING(20), allowNull: false },
      name: { type: DataTypes.STRING(120), allowNull: false },
      slug: { type: DataTypes.STRING(16), allowNull: true, unique: true },
      content: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
      style: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
      is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      hide_footer: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      ...timestamps,
    });
    await queryInterface.addIndex('qr_codes', ['user_id']);

    await queryInterface.createTable('pages', {
      id: { type: DataTypes.UUID, primaryKey: true },
      qr_code_id: { ...fk('qr_codes'), unique: true },
      type: { type: DataTypes.STRING(20), allowNull: false },
      data: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
      theme: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
      ...timestamps,
    });

    await queryInterface.createTable('uploads', {
      id: { type: DataTypes.UUID, primaryKey: true },
      user_id: fk('users'),
      kind: { type: DataTypes.STRING(10), allowNull: false },
      path: { type: DataTypes.STRING(255), allowNull: false },
      mime: { type: DataTypes.STRING(50), allowNull: false },
      size_bytes: { type: DataTypes.INTEGER, allowNull: false },
      created_at: { type: DataTypes.DATE, allowNull: false },
    });
    await queryInterface.addIndex('uploads', ['user_id']);

    await queryInterface.createTable('saved_styles', {
      id: { type: DataTypes.UUID, primaryKey: true },
      user_id: fk('users'),
      name: { type: DataTypes.STRING(60), allowNull: false },
      style: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
      ...timestamps,
    });
    await queryInterface.addIndex('saved_styles', ['user_id']);

    await queryInterface.createTable('scans', {
      id: { type: DataTypes.UUID, primaryKey: true },
      qr_code_id: fk('qr_codes'),
      scanned_at: { type: DataTypes.DATE, allowNull: false },
      device: { type: DataTypes.STRING(10), allowNull: false },
      country: { type: DataTypes.STRING(2), allowNull: true },
      referrer: { type: DataTypes.STRING(500), allowNull: true },
    });
    await queryInterface.addIndex('scans', ['qr_code_id', 'scanned_at']);

    await queryInterface.createTable('abuse_reports', {
      id: { type: DataTypes.UUID, primaryKey: true },
      qr_code_id: fk('qr_codes'),
      reason: { type: DataTypes.STRING(20), allowNull: false },
      details: { type: DataTypes.STRING(1000), allowNull: true },
      status: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'open' },
      ...timestamps,
    });
    await queryInterface.addIndex('abuse_reports', ['status', 'created_at']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('abuse_reports');
    await queryInterface.dropTable('scans');
    await queryInterface.dropTable('saved_styles');
    await queryInterface.dropTable('uploads');
    await queryInterface.dropTable('pages');
    await queryInterface.dropTable('qr_codes');
  },
};
