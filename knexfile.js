// Knex configuration: tells Knex how to connect to PostgreSQL.
// Secrets come from environment variables / .env (never hard-code them here).
require('dotenv').config({ quiet: true });

function buildConnection(useSsl) {
  if (process.env.DATABASE_URL) {
    return {
      connectionString: process.env.DATABASE_URL,
      ssl: useSsl ? { rejectUnauthorized: false } : false,
    };
  }

  return {
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    database: process.env.DB_NAME || 'findly',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD,
  };
}

module.exports = {
  development: {
    client: 'pg',
    connection: buildConnection(false),
  },
  production: {
    client: 'pg',
    connection: buildConnection(true),
  },
};
