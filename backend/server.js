const app = require('./app');
const path = require('path');
const { testConnection, pool } = require('./config/db');
const { validateJwtSecrets } = require('./config/auth');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const PORT = parseInt(process.env.PORT || '5000', 10);

async function startServer() {
  console.log('Starting PlacementPro REST API Server...');

  try {
    validateJwtSecrets();
  } catch (error) {
    console.error(`[Authentication] ${error.message}`);
    await pool.end();
    process.exit(1);
  }

  const dbOk = await testConnection();
  if (!dbOk) {
    console.error('Fatal: Could not connect to the configured TiDB database. Server startup aborted.');
    await pool.end();
    process.exit(1);
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n======================================================`);
    console.log(` PlacementPro Backend running on http://localhost:${PORT}`);
    console.log(` Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(` Health Check: http://localhost:${PORT}/api/health`);
    console.log(`======================================================\n`);
  });

  // Graceful shutdown handling
  const shutdown = () => {
    console.log('\nReceived shutdown signal. Closing server...');
    server.close(() => {
      pool.end().then(() => {
        console.log('PlacementPro Backend server and database pool terminated cleanly.');
        process.exit(0);
      }).catch((error) => {
        console.error(`[Shutdown] Database pool close failed: ${error.message}`);
        process.exit(1);
      });
    });
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer();
