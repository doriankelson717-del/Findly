// Live database connection used by the app.
// knexfile.js holds the settings; this file creates the actual connection object.
const knex = require('knex');
const config = require('../knexfile').development;

const db = knex(config);

module.exports = db;
