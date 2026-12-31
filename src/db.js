// Live database connection used by the app.
// knexfile.js holds the settings; this file creates the actual connection object.
const knex = require('knex');
const pg = require('pg');
const environment = process.env.NODE_ENV || 'development';
const config = require('../knexfile')[environment];

// Return PostgreSQL DATE columns (OID 1082) as YYYY-MM-DD strings.
// Without this, pg converts them to JS Date objects and timezone
// serialization can shift the calendar day in JSON responses.
pg.types.setTypeParser(1082, (value) => value);

const db = knex(config);

module.exports = db;
