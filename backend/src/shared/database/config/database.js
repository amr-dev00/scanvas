// dotenv is only needed for local dev outside Docker; load it if available
try { require('dotenv').config({ quiet: true }); } catch (_) {}

module.exports = {
  development: {
    username: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_DATABASE || 'scanvas',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    dialect: 'postgres',
    schema: process.env.DB_SCHEMA || 'public',
    logging: false,
  },
};
