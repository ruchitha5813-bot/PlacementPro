// Additive TiDB initializer. It never drops or recreates tables and never runs seed data.
const fs = require('fs');
const path = require('path');
const { pool, getDbConfig } = require('../config/db');

function statementsFrom(file) {
  return fs.readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .filter((line) => !/^\s*--/.test(line))
    .join('\n')
    .split(';')
    .map((statement) => statement.trim())
    .filter(Boolean);
}

async function initDatabase() {
  const config = getDbConfig();
  const connection = await pool.getConnection();
  try {
    const [rows] = await connection.query('SELECT DATABASE() AS database_name, @@GLOBAL.tidb_enable_check_constraint AS checks_enabled');
    if (rows[0]?.database_name !== config.database) throw new Error('Connected database does not match DB_NAME; refusing initialization.');
    if (Number(rows[0]?.checks_enabled) !== 1) throw new Error('CHECK constraints are disabled in TiDB. Enable tidb_enable_check_constraint in the cluster settings, then retry.');

    const databaseDir = path.join(__dirname, '../../database');
    for (const [file, label] of [
      ['schema.sql', 'tables'],
      ['views.sql', 'views'],
      ['indexes.sql', 'indexes']
    ]) {
      for (const statement of statementsFrom(path.join(databaseDir, file))) await connection.query(statement);
      console.log(`[Database] Applied additive ${label} definitions.`);
    }
    console.log('[Database] TiDB initialization complete. No records were inserted, updated, or deleted.');
  } finally {
    connection.release();
    await pool.end();
  }
}

initDatabase().catch((error) => {
  console.error(`[Database] Initialization failed: ${error.message}`);
  process.exitCode = 1;
});
