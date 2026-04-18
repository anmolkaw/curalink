import http from 'http';

import { app } from './app';
import { connectToDatabase, disconnectFromDatabase } from './config/db';
import { env } from './config/env';
import { logger } from './lib/logger';

const startServer = async (): Promise<void> => {
  await connectToDatabase();

  const server = http.createServer(app);

  server.listen(env.PORT, () => {
    logger.info(`Server listening on http://localhost:${env.PORT}`);
  });

  const shutdown = async (): Promise<void> => {
    logger.info('Shutdown signal received');

    server.close(async () => {
      await disconnectFromDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => {
    void shutdown();
  });

  process.on('SIGTERM', () => {
    void shutdown();
  });
};

void startServer().catch((error: unknown) => {
  logger.error('Failed to start server', error);
  process.exit(1);
});
