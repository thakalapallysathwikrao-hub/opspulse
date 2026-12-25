const dotenv = require('dotenv');
dotenv.config();

const app = require('./app');
const { connectDB, disconnectDB } = require('./config/db');

const PORT = parseInt(process.env.PORT, 10) || 5000;

let server;

const startServer = async () => {
  try {
    const conn = await connectDB();
    console.log(
      `[DB] Connected to MongoDB at ${conn.connection.host}/${conn.connection.name}`
    );

    server = app.listen(PORT, () => {
      console.log(`[API] OpsPulse server running on http://localhost:${PORT}`);
      console.log(`[API] Health check: http://localhost:${PORT}/api/health`);
    });
  } catch (err) {
    console.error('[BOOT] Failed to start OpsPulse server:', err.message);
    process.exit(1);
  }
};

const shutdown = async (signal) => {
  console.log(`\n[SHUTDOWN] Received ${signal}. Closing server gracefully...`);
  if (server) {
    server.close(async () => {
      await disconnectDB();
      console.log('[SHUTDOWN] MongoDB disconnected. Exiting.');
      process.exit(0);
    });
  } else {
    await disconnectDB();
    process.exit(0);
  }
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer();
