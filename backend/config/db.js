const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

function required(name) {
  const value = process.env[name];
  if (!value || !value.trim()) throw new Error(`Missing required database setting: ${name}`);
  return value.trim();
}

function getDbConfig() {
  const host = required('DB_HOST');
  const user = required('DB_USER');
  const password = required('DB_PASSWORD');
  const database = required('DB_NAME');
  const port = Number(process.env.DB_PORT || 4000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('DB_PORT must be a valid TCP port.');
  if (/^(localhost|127(?:\.\d{1,3}){3}|::1)$/i.test(host)) throw new Error('DB_HOST must point to the configured TiDB Cloud endpoint, not a local database.');
  if (String(process.env.DB_SSL).toLowerCase() !== 'true') throw new Error('DB_SSL=true is required for TiDB Cloud connections.');

  const ssl = { minVersion: 'TLSv1.2', rejectUnauthorized: true };
  if (process.env.DB_SSL_CA_PATH?.trim()) ssl.ca = fs.readFileSync(path.resolve(process.env.DB_SSL_CA_PATH.trim()), 'utf8');
  return {
    host, port, user, password, database, ssl,
    waitForConnections: true,
    connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10),
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000,
    dateStrings: true
  };
}

let pool;
let configError;
try {
  pool = mysql.createPool(getDbConfig());
} catch (error) {
  configError = error;
  // Keep importing the Express app possible for database-free API checks.
  pool = { getConnection: async () => { throw configError; }, query: async () => { throw configError; }, end: async () => {} };
}

async function testConnection() {
  if (configError) {
    console.error(`[Database] Configuration error: ${configError.message}`);
    return false;
  }
  let connection;
  try {
    connection = await pool.getConnection();
    const [rows] = await connection.query('SELECT DATABASE() AS database_name, @@GLOBAL.tidb_enable_check_constraint AS checks_enabled');
    if (rows[0]?.database_name !== process.env.DB_NAME) throw new Error('Connected database does not match DB_NAME.');
    if (Number(rows[0]?.checks_enabled) !== 1) throw new Error('TiDB CHECK constraints are disabled; enable tidb_enable_check_constraint before starting PlacementPro.');
    console.log('[Database] TiDB Cloud connection and database checks are ready.');
    return true;
  } catch (error) {
    console.error(`[Database] Connection check failed: ${error.message}`);
    return false;
  } finally {
    connection?.release();
  }
}

module.exports = { pool, testConnection, getDbConfig };
