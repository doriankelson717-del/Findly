// Knex configuration: tells Knex how to connect to PostgreSQL.
// Secrets come from .env (never hard-code them here).
require('dotenv').config({ quiet: true });

module.exports = {
  development: {
    client: 'pg',
    connection: {
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 5432,
      database: process.env.DB_NAME || 'findly',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD,
    },
  },
};
