const app = require('./app');
const connectDB = require('./config/db');
const { env, validateEnv } = require('./config/env');
const { ensurePresetOrganizations } = require('./utils/seed');

async function start() {
  const { errors, warnings } = validateEnv();
  warnings.forEach((w) => console.warn(`[ENV WARNING] ${w}`));
  if (errors.length > 0) {
    errors.forEach((e) => console.error(`[ENV ERROR] ${e}`));
    process.exit(1);
  }

  await connectDB();
  await ensurePresetOrganizations();

  const server = app.listen(env.port, () => {
    console.log(
      `[API] CampusDrive server running on port ${env.port} (${env.nodeEnv}) | Storage: ${env.storageProvider}`
    );
  });

  const shutdown = () => {
    console.log('\n[API] Shutting down gracefully...');
    server.close(() => process.exit(0));
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

start().catch((err) => {
  console.error('[Fatal] Failed to start server:', err);
  process.exit(1);
});
